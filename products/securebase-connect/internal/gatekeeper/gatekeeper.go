package gatekeeper

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"os"
	"strings"
	"time"

	"github.com/open-policy-agent/opa/v1/ast"
	"github.com/open-policy-agent/opa/v1/rego"

	"github.com/cedrickbyrd/securebase-mvno/internal/attestation"
	"github.com/cedrickbyrd/securebase-mvno/internal/provider"
)

const (
	// ActionPermitXDPForward matches the Rego v1 allow action output.
	ActionPermitXDPForward = "PERMIT_XDP_FORWARD"
	// ActionQuarantine matches the Rego v1 fail-closed default action output.
	ActionQuarantine = "QUARANTINE"
)

// OverlayInput is the structured cellular posture evaluated against mvno_overlay.rego.
type OverlayInput struct {
	ICCID              string `json:"iccid"`
	IMSI               string `json:"imsi,omitempty"`
	SessionID          string `json:"session_id,omitempty"`
	AssignedPrivateIP  string `json:"assigned_private_ip"`
	PublicBreakout     bool   `json:"public_breakout"`
	TunnelState        string `json:"tunnel_state"`
	EnforceIMEILock    bool   `json:"enforce_imei_lock"`
	IMEI               string `json:"imei"`
	ExpectedIMEI       string `json:"expected_imei"`
	APN                string `json:"apn"`
	RequireUSResidency bool   `json:"require_us_residency"`
	MCC                string `json:"mcc"`
}

// PolicyDecision captures the deterministic output of the pre-compiled OPA query.
type PolicyDecision struct {
	Action     string                        `json:"action"`
	Allow      bool                          `json:"allow"`
	Violations []attestation.ViolationRecord `json:"violations"`
}

// AdmissionResult summarizes the complete Policy-Before-Packet enforcement outcome.
type AdmissionResult struct {
	Decision         PolicyDecision                  `json:"decision"`
	XDPApplied       XDPVerdict                      `json:"xdp_applied"`
	XDPRolledBack    bool                            `json:"xdp_rolled_back"`
	CarrierSuspended bool                            `json:"carrier_suspended"`
	Receipt          *attestation.AttestationReceipt `json:"receipt,omitempty"`
}

// Config wires together the OPA policy source, MVNO provider, XDP controller, and WORM writer.
type Config struct {
	PolicyPath   string
	PolicySource string
	MVNO         provider.MVNOProvider
	XDP          XDPController
	WORMWriter   *attestation.WORMWriter
	Now          func() time.Time
}

// Gatekeeper pre-compiles the OPA Rego v1 overlay at startup and enforces
// Policy-Before-Packet admission with fail-closed XDP rollback on WORM failure.
type Gatekeeper struct {
	prepared rego.PreparedEvalQuery
	mvno     provider.MVNOProvider
	xdp      XDPController
	worm     *attestation.WORMWriter
	nowFn    func() time.Time
}

// NewGatekeeper compiles mvno_overlay.rego once into a reusable rego.PreparedEvalQuery.
func NewGatekeeper(ctx context.Context, cfg Config) (*Gatekeeper, error) {
	if cfg.MVNO == nil {
		return nil, errors.New("gatekeeper requires non-nil MVNOProvider")
	}
	if cfg.XDP == nil {
		return nil, errors.New("gatekeeper requires non-nil XDPController")
	}
	if cfg.WORMWriter == nil {
		return nil, errors.New("gatekeeper requires non-nil WORMWriter")
	}

	policySrc := cfg.PolicySource
	policyName := "mvno_overlay.rego"
	if strings.TrimSpace(policySrc) == "" {
		if strings.TrimSpace(cfg.PolicyPath) == "" {
			return nil, errors.New("gatekeeper requires either PolicyPath or PolicySource")
		}
		raw, err := os.ReadFile(cfg.PolicyPath)
		if err != nil {
			return nil, fmt.Errorf("read rego policy %s: %w", cfg.PolicyPath, err)
		}
		policySrc = string(raw)
		policyName = cfg.PolicyPath
	}

	prepared, err := rego.New(
		rego.Query("data.securebase.mvno.overlay.decision"),
		rego.Module(policyName, policySrc),
		rego.SetRegoVersion(ast.RegoV1),
	).PrepareForEval(ctx)
	if err != nil {
		return nil, fmt.Errorf("pre-compile OPA Rego v1 overlay: %w", err)
	}

	nowFn := cfg.Now
	if nowFn == nil {
		nowFn = time.Now
	}

	return &Gatekeeper{
		prepared: prepared,
		mvno:     cfg.MVNO,
		xdp:      cfg.XDP,
		worm:     cfg.WORMWriter,
		nowFn:    nowFn,
	}, nil
}

// EvaluatePolicy evaluates input against the pre-compiled OPA Rego v1 query.
func (g *Gatekeeper) EvaluatePolicy(ctx context.Context, input OverlayInput) (*PolicyDecision, error) {
	results, err := g.prepared.Eval(ctx, rego.EvalInput(input))
	if err != nil {
		return nil, fmt.Errorf("opa rego eval failed: %w", err)
	}
	if len(results) == 0 || len(results[0].Expressions) == 0 {
		return nil, errors.New("opa rego eval returned empty decision result")
	}

	rawJSON, err := json.Marshal(results[0].Expressions[0].Value)
	if err != nil {
		return nil, fmt.Errorf("marshal opa decision value: %w", err)
	}

	var decision PolicyDecision
	if err := json.Unmarshal(rawJSON, &decision); err != nil {
		return nil, fmt.Errorf("unmarshal opa decision value: %w", err)
	}
	return &decision, nil
}

// EvaluateAndEnforce executes the complete Sovereign Connect admission loop:
// 1. Evaluate OverlayInput against the pre-compiled OPA query.
// 2. On allow: invoke xdp.PermitIP and seal WORM receipt; if WORM write fails,
//    fail closed immediately via xdp.DropIP rollback and return an error.
// 3. On deny: invoke xdp.DropIP, invoke mvno.SuspendSession, and seal WORM receipt.
func (g *Gatekeeper) EvaluateAndEnforce(ctx context.Context, input OverlayInput) (*AdmissionResult, error) {
	if strings.TrimSpace(input.ICCID) == "" {
		return nil, errors.New("admission requires non-empty ICCID")
	}

	privateIP := net.ParseIP(strings.TrimSpace(input.AssignedPrivateIP))
	if privateIP == nil {
		return nil, fmt.Errorf("admission requires valid AssignedPrivateIP: got %q", input.AssignedPrivateIP)
	}

	decision, err := g.EvaluatePolicy(ctx, input)
	if err != nil {
		return nil, err
	}

	now := g.nowFn().UTC()
	basePayload := attestation.DecisionPayload{
		ICCID:          input.ICCID,
		IMSI:           input.IMSI,
		IMEI:           input.IMEI,
		PrivateIP:      privateIP.String(),
		APN:            input.APN,
		MCC:            input.MCC,
		PublicBreakout: input.PublicBreakout,
		TunnelState:    input.TunnelState,
		Action:         decision.Action,
		Allowed:        decision.Allow,
		Violations:     decision.Violations,
		DecidedAtUTC:   now,
	}

	if decision.Allow && decision.Action == ActionPermitXDPForward {
		if err := g.xdp.PermitIP(privateIP); err != nil {
			return nil, fmt.Errorf("xdp PermitIP failed for %s: %w", privateIP.String(), err)
		}

		basePayload.XDPAction = string(XDPVerdictPermitted)
		basePayload.CarrierAction = "NONE"

		receipt, err := g.worm.WriteReceipt(ctx, basePayload)
		if err != nil {
			// Fail-closed rollback: never allow unattested packet flow through the VPC.
			rollbackErr := g.xdp.DropIP(privateIP)
			res := &AdmissionResult{
				Decision:      *decision,
				XDPApplied:    XDPVerdictDropped,
				XDPRolledBack: rollbackErr == nil,
			}
			if rollbackErr != nil {
				return res, fmt.Errorf("worm attestation failed (%v) AND xdp rollback failed (%w)", err, rollbackErr)
			}
			return res, fmt.Errorf("fail-closed xdp rollback executed after worm attestation failure: %w", err)
		}

		return &AdmissionResult{
			Decision:         *decision,
			XDPApplied:       XDPVerdictPermitted,
			XDPRolledBack:    false,
			CarrierSuspended: false,
			Receipt:          receipt,
		}, nil
	}

	// Deny / Quarantine path
	if err := g.xdp.DropIP(privateIP); err != nil {
		return nil, fmt.Errorf("xdp DropIP failed for %s: %w", privateIP.String(), err)
	}

	controls := make([]string, 0, len(decision.Violations))
	reasons := make([]string, 0, len(decision.Violations))
	for _, v := range decision.Violations {
		controls = append(controls, v.Control)
		reasons = append(reasons, fmt.Sprintf("[%s] %s", v.Control, v.Reason))
	}
	if len(reasons) == 0 {
		reasons = append(reasons, "Policy-Before-Packet overlay defaulted to QUARANTINE")
	}

	suspendErr := g.mvno.SuspendSession(ctx, provider.QuarantineRequest{
		ICCID:          input.ICCID,
		IMSI:           input.IMSI,
		IMEI:           input.IMEI,
		PrivateIP:      privateIP,
		SessionID:      input.SessionID,
		Reason:         strings.Join(reasons, "; "),
		Controls:       controls,
		RequestedAtUTC: now,
	})

	carrierAction := "SUSPENDED"
	if suspendErr != nil {
		carrierAction = "SUSPEND_FAILED"
	}

	basePayload.XDPAction = string(XDPVerdictDropped)
	basePayload.CarrierAction = carrierAction

	receipt, wormErr := g.worm.WriteReceipt(ctx, basePayload)
	res := &AdmissionResult{
		Decision:         *decision,
		XDPApplied:       XDPVerdictDropped,
		XDPRolledBack:    false,
		CarrierSuspended: suspendErr == nil,
		Receipt:          receipt,
	}

	if suspendErr != nil && wormErr != nil {
		return res, fmt.Errorf("carrier suspend failed (%v) and worm attestation failed (%w)", suspendErr, wormErr)
	}
	if suspendErr != nil {
		return res, fmt.Errorf("carrier suspend failed (xdp dropped and attested): %w", suspendErr)
	}
	if wormErr != nil {
		return res, fmt.Errorf("worm attestation failed on quarantine decision: %w", wormErr)
	}

	return res, nil
}

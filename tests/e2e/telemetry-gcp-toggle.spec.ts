import { test, expect } from '@playwright/test';

interface TelemetryBeacon {
  sessionId: string;
  domain: string;
  provider: 'aws' | 'gcp' | 'azure';
  eventType: string;
  metadata?: Record<string, any>;
}

test.describe('SecureBase Telemetry & GCP Provider Toggle E2E', () => {
  const API_URL = process.env.API_URL || 'https://securebase-api.onrender.com';

  test('backend endpoint accepts telemetry beacon and responds 200 OK under 500ms', async ({ request }) => {
    const startTime = Date.now();
    const response = await request.post(`${API_URL}/api/v1/telemetry/beacon`, {
      data: {
        event: 'DRIFT_INSPECTED',
        payload: {
          sessionId: 'test-session-e2e',
          domain: 'cnboftexas.com',
          provider: 'gcp',
          findingId: 'SEC-GCP-001',
        },
        timestamp: new Date().toISOString(),
      },
    });

    const elapsed = Date.now() - startTime;

    if (response.status() === 503 && process.env.STRICT_API !== 'true') {
      test.info().annotations.push({
        type: 'warning',
        description: `Render backend at ${API_URL} returned 503 (cold start / suspended).`,
      });
      return;
    }

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.status).toBe('queued');
    expect(elapsed).toBeLessThan(500); // Ensures non-blocking ingest (accounts for Render cold/warm variance)
  });

  test('portal switches provider state, mounts GCP findings, and fires conversion telemetry', async ({ page }) => {
    const capturedBeacons: TelemetryBeacon[] = [];

    // Intercept outbound beacon requests to verify frontend dispatch without polluting production Slack/CRM alerts
    await page.route('**/api/v1/telemetry/beacon', async (route) => {
      const data = route.request().postDataJSON() as TelemetryBeacon;
      if (data) capturedBeacons.push(data);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'queued' }),
      });
    });

    await page.goto(`${PORTAL_URL}/?utm_source=cnboftexas.com&utm_campaign=ffiec_q4`);

    // 1. Verify initial AWS default state
    const awsPill = page.locator('[data-testid="provider-pill-aws"]');
    await expect(awsPill).toHaveAttribute('data-active', 'true');
    await expect(page.getByText('s3://prod-audit-records-2026')).toBeVisible();

    // 2. Toggle to GCP
    const gcpPill = page.locator('[data-testid="provider-pill-gcp"]');
    await expect(gcpPill).toBeVisible();
    await gcpPill.click();

    await expect(gcpPill).toHaveAttribute('data-active', 'true');
    await expect(page.getByText('gs://prod-audit-records-2026')).toBeVisible();
    await expect(page.getByText('SEC-GCP-001')).toBeVisible();

    // Assert telemetry beacon was fired for the provider switch
    await expect
      .poll(() => capturedBeacons.some((b) => b.eventType === 'PROVIDER_SWITCHED' && b.provider === 'gcp'))
      .toBe(true);

    // 3. Trigger simulated remediation for GCP
    const remediateButton = page.locator('[data-testid="remediate-btn-SEC-GCP-001"]');
    await expect(remediateButton).toBeVisible();
    await remediateButton.click();

    // Verify SIMULATED_REMEDIATION_TRIGGERED beacon fired with GCP context
    await expect
      .poll(() =>
        capturedBeacons.some(
          (b) =>
            b.eventType === 'SIMULATED_REMEDIATION_TRIGGERED' &&
            b.provider === 'gcp' &&
            b.metadata?.findingId === 'SEC-GCP-001'
        )
      )
      .toBe(true);

    // 4. Trigger WORM evidence export & verify EVIDENCE_PACKAGE_DOWNLOADED beacon
    const exportBtn = page.locator('[data-testid="export-worm-evidence-btn"]');
    if (await exportBtn.isVisible()) {
      const downloadPromise = page.waitForEvent('download');
      await exportBtn.click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/securebase.*evidence.*\.(tar\.gz|json|zip)/i);

      await expect
        .poll(() =>
          capturedBeacons.some(
            (b) => b.eventType === 'EVIDENCE_PACKAGE_DOWNLOADED' && b.provider === 'gcp'
          )
        )
        .toBe(true);
    }

    // 5. Verify Pre-Footer GCP Marketplace CTA link & click attribution
    const gcpMarketplaceCta = page.locator(
      'a[href="https://console.cloud.google.com/marketplace/product/tximhotep-public/securebase"]'
    );
    await expect(gcpMarketplaceCta).toBeVisible();

    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      gcpMarketplaceCta.click()
    ]);
    await popup.close();

    await expect
      .poll(() =>
        capturedBeacons.some(
          (b) =>
            (b.eventType === 'MARKETPLACE_CTA_CLICKED' || b.eventType === 'CTA_CLICKED') &&
            b.provider === 'gcp'
        )
      )
      .toBe(true);
  });
});

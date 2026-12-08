terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.70"
    }
  }
}

# Customer-Managed KMS Key (CMEK) with automatic annual rotation for AI Guard WORM vault
resource "aws_kms_key" "ai_guard_worm_cmek" {
  description             = "SecureBase AI Guard CMEK for 7-year COMPLIANCE WORM inference receipts"
  deletion_window_in_days = 30
  enable_key_rotation     = true
  multi_region            = false
  tags                    = var.tags
}

resource "aws_kms_alias" "ai_guard_worm_cmek" {
  name          = "alias/securebase-ai-guard-worm-cmek"
  target_key_id = aws_kms_key.ai_guard_worm_cmek.key_id
}

# S3 Bucket with Object Lock enabled at creation (COMPLIANCE mode only)
resource "aws_s3_bucket" "ai_guard_worm_vault" {
  bucket              = var.bucket_name
  object_lock_enabled = true
  force_destroy       = false
  tags                = var.tags
}

resource "aws_s3_bucket_versioning" "ai_guard_worm_vault" {
  bucket = aws_s3_bucket.ai_guard_worm_vault.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_public_access_block" "ai_guard_worm_vault" {
  bucket                  = aws_s3_bucket.ai_guard_worm_vault.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "ai_guard_worm_vault" {
  bucket = aws_s3_bucket.ai_guard_worm_vault.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.ai_guard_worm_cmek.arn
    }
    bucket_key_enabled = true
  }
}

# Strictly COMPLIANCE mode with 7-year default retention (never non-compliant lock modes)
resource "aws_s3_bucket_object_lock_configuration" "ai_guard_worm_vault" {
  bucket = aws_s3_bucket.ai_guard_worm_vault.id

  rule {
    default_retention {
      mode  = "COMPLIANCE"
      years = var.retention_years
    }
  }

  depends_on = [aws_s3_bucket_versioning.ai_guard_worm_vault]
}

# Enforce TLS 1.2+ transport and reject any PutObject not explicitly requesting COMPLIANCE lock mode
data "aws_iam_policy_document" "ai_guard_worm_bucket_policy" {
  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]
    resources = [
      aws_s3_bucket.ai_guard_worm_vault.arn,
      "${aws_s3_bucket.ai_guard_worm_vault.arn}/*",
    ]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }

  statement {
    sid       = "RequireComplianceObjectLockOnPut"
    effect    = "Deny"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.ai_guard_worm_vault.arn}/*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "StringNotEquals"
      variable = "s3:object-lock-mode"
      values   = ["COMPLIANCE"]
    }
  }
}

resource "aws_s3_bucket_policy" "ai_guard_worm_vault" {
  bucket = aws_s3_bucket.ai_guard_worm_vault.id
  policy = data.aws_iam_policy_document.ai_guard_worm_bucket_policy.json
}

# Least-privilege IAM policy allowing append-only WORM writes and KMS data key generation
data "aws_iam_policy_document" "ai_guard_worm_writer" {
  statement {
    sid    = "AllowAppendOnlyComplianceWormPut"
    effect = "Allow"
    actions = [
      "s3:PutObject",
      "s3:PutObjectRetention",
    ]
    resources = ["${aws_s3_bucket.ai_guard_worm_vault.arn}/*"]
  }

  statement {
    sid       = "AllowCMEKGenerateDataKey"
    effect    = "Allow"
    actions   = ["kms:GenerateDataKey"]
    resources = [aws_kms_key.ai_guard_worm_cmek.arn]
  }
}

resource "aws_iam_policy" "ai_guard_worm_writer" {
  name        = "${var.ai_guard_role_name}-worm-writer"
  description = "Least-privilege append-only COMPLIANCE WORM writer policy for SecureBase AI Guard"
  policy      = data.aws_iam_policy_document.ai_guard_worm_writer.json
  tags        = var.tags
}

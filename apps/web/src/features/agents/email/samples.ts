/**
 * Made-up emails for the "Try a sample" buttons. Every domain ends in .example, which cannot exist,
 * so a sample is never looked up and never names a real sender.
 */
export const EMAIL_SAMPLES = {
  spoof: `Delivered-To: ravi.sample@mail.example
Received: from mx.mail.example by mail.example with SMTP id s1; Thu, 10 Dec 2026 21:41:07 +0530
Return-Path: <bounce-7731@bulk-mailer.example>
Received: from bulk-mailer.example (203.0.113.77) by mx.mail.example; Thu, 10 Dec 2026 21:41:05 +0530
Authentication-Results: mx.mail.example;
       dkim=none (message not signed);
       spf=fail (mx.mail.example: 203.0.113.77 is not allowed to send for secure-notice.example) smtp.mailfrom=bounce-7731@bulk-mailer.example;
       dmarc=fail (p=NONE) header.from=secure-notice.example
From: "SBI Customer Care" <alert@secure-notice.example>
Reply-To: sbi.kyc.desk@freemail.example
To: ravi.sample@mail.example
Subject: Action needed: your KYC is pending
Date: Thu, 10 Dec 2026 21:41:00 +0530
Content-Type: text/plain; charset=utf-8

Dear Customer,

Your account will be blocked today because your KYC is pending. Update it now at
http://secure-notice.example/kyc-update and keep your OTP ready.

SBI Customer Care
`,
  signed: `Delivered-To: ravi.sample@mail.example
Received: from mx.mail.example by mail.example with SMTP id s2; Fri, 11 Dec 2026 08:02:11 +0530
Return-Path: <bounce@news.shop.example>
Received: from out.news.shop.example (198.51.100.20) by mx.mail.example; Fri, 11 Dec 2026 08:02:10 +0530
Authentication-Results: mx.mail.example;
       dkim=pass header.d=shop.example header.s=news;
       spf=pass smtp.mailfrom=bounce@news.shop.example;
       dmarc=pass (p=REJECT) header.from=news.shop.example
DKIM-Signature: v=1; a=rsa-sha256; d=shop.example; s=news; b=c2FtcGxl
From: Sample Shop <hello@news.shop.example>
To: ravi.sample@mail.example
Subject: This week at Sample Shop
Date: Fri, 11 Dec 2026 08:02:00 +0530
Content-Type: text/plain; charset=utf-8

New arrivals are in the shop this week. Thank you for reading our newsletter.
`,
} as const;

export type EmailSample = keyof typeof EMAIL_SAMPLES;

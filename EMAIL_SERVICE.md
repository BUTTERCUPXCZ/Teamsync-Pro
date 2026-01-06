# Email Service Documentation

## Overview

The application now includes a proper email service that sends OTP (One-Time Password) codes for email verification during user registration.

## How It Works

### Development Mode (Current Setup)

Since SMTP credentials are not configured in `.env`, the email service automatically uses **Ethereal Email** - a fake SMTP service for testing emails:

1. When a user registers, an OTP is generated and sent via email
2. The email is captured by Ethereal (not sent to a real inbox)
3. Check your backend console logs for the preview URL
4. Visit the preview URL to see the email content and OTP code

**Example log output:**
```
[EmailService] Test account created: chyp6nd3hukwkhvh@ethereal.email
View emails at: https://ethereal.email/messages
[EmailService] OTP email sent to user@example.com. Message ID: <xxx>
Preview URL: https://ethereal.email/message/xxx
```

### Testing the Registration Flow

1. Start the backend: `cd backend && npm run start:dev`
2. Start the frontend: `cd frontend && npm run dev`
3. Go to the registration page
4. Enter your details and submit
5. Check the backend console logs for the Ethereal preview URL
6. Open the preview URL to see the OTP email
7. Copy the 6-digit OTP code from the email
8. Enter it on the email verification page

## Production Setup

For production, configure SMTP credentials in `backend/.env`:

### Option 1: Gmail (Free)

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-specific-password
SMTP_FROM="TeamSync Pro <your-email@gmail.com>"
```

**Note:** You need to generate an App-Specific Password in your Google Account settings.

### Option 2: SendGrid (Recommended for Production)

```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-api-key
SMTP_FROM="TeamSync Pro <noreply@yourdomain.com>"
```

### Option 3: Mailgun

```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@your-mailgun-domain.com
SMTP_PASS=your-mailgun-smtp-password
SMTP_FROM="TeamSync Pro <noreply@yourdomain.com>"
```

### Option 4: AWS SES

```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=your-aws-access-key
SMTP_PASS=your-aws-secret-key
SMTP_FROM="TeamSync Pro <noreply@yourdomain.com>"
```

## Email Templates

The service includes professionally designed HTML email templates:

### OTP Verification Email
- Clean, modern design
- Large, easy-to-read OTP code
- 10-minute expiration notice
- Responsive layout

### Password Reset Email (for future use)
- Reset password button
- Clickable link fallback
- 1-hour expiration notice
- Security warnings

## Features

- ✅ Automatic OTP generation (6-digit secure code)
- ✅ Beautiful HTML email templates
- ✅ Development mode with Ethereal Email
- ✅ Production-ready SMTP support
- ✅ Error handling and logging
- ✅ Preview URLs for development testing
- ✅ Support for multiple email providers

## Troubleshooting

### Emails not being sent in production

1. Verify SMTP credentials in `.env`
2. Check if your email provider requires app-specific passwords
3. Ensure port 587 is not blocked by your firewall
4. Check backend logs for specific error messages

### Gmail "Less secure app" error

Gmail requires App-Specific Passwords. Generate one at:
https://myaccount.google.com/apppasswords

### Can't see preview URL in development

Make sure you're looking at the backend console logs, not the frontend. The preview URL is logged by NestJS when the email is sent.

## Code Structure

```
backend/src/
  ├── email/
  │   ├── email.service.ts    # Main email service
  │   └── email.module.ts     # Email module
  ├── auth/
  │   ├── auth.service.ts     # Uses EmailService to send OTPs
  │   └── auth.controller.ts  # Register, verify, resend endpoints
  └── app.module.ts           # Imports EmailModule
```

## Future Enhancements

- [ ] Email templates for password reset
- [ ] Welcome email after verification
- [ ] Team invitation emails
- [ ] Email notification preferences
- [ ] Email delivery tracking
- [ ] Queue system for bulk emails

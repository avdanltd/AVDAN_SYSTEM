import logging
from html import escape as html_escape

import resend

from core.config import settings

logger = logging.getLogger(__name__)

# Configure resend client globally
if settings.resend_api_key:
    resend.api_key = settings.resend_api_key

# ── Brand Styling Constants ──
# Royal Blue: HSL 220, 85%, 50% -> #115DF2
COLOR_PRIMARY = "#115DF2"
# Orange/Amber Highlight: HSL 35, 95%, 55% -> #F59E0B
COLOR_HIGHLIGHT = "#F59E0B"
# Dark Navy: HSL 225, 60%, 10% -> #0A1226
COLOR_TEXT = "#0A1226"
COLOR_BG = "#F3F4F6"
COLOR_WHITE = "#FFFFFF"
LOGO_URL = "https://api.avdanstore.com/static/logo.png"

def contact_email_for(role: str | None) -> str:
    """Customers get the customer inbox; every other audience (vendors, riders, hub agents,
    admins, investors) gets the business inbox."""
    if role is None or role == "customer":
        return settings.support_email_customer
    return settings.support_email_business


def _wrap_in_template(
    content_html: str, preview_text: str = "AVDAN Notification", role: str | None = "customer"
) -> str:
    """Wraps body content inside the standard AVDAN HTML brand email template wrapper."""
    return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AVDAN</title>
  <style>
    body {{
      margin: 0;
      padding: 0;
      background-color: {COLOR_BG};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: {COLOR_TEXT};
      -webkit-font-smoothing: antialiased;
    }}
    .wrapper {{
      width: 100%;
      background-color: {COLOR_BG};
      padding: 40px 0;
    }}
    .container {{
      max-width: 600px;
      margin: 0 auto;
      background-color: {COLOR_WHITE};
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    }}
    .header {{
      background-color: {COLOR_PRIMARY};
      padding: 30px;
      text-align: center;
      border-bottom: 4px solid {COLOR_HIGHLIGHT};
    }}
    .header img {{
      height: 48px;
      margin-bottom: 10px;
    }}
    .header h1 {{
      margin: 0;
      color: {COLOR_WHITE};
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.025em;
    }}
    .content {{
      padding: 40px 30px;
      line-height: 1.6;
    }}
    .footer {{
      background-color: {COLOR_TEXT};
      color: #9CA3AF;
      padding: 20px 30px;
      text-align: center;
      font-size: 12px;
    }}
    .footer a {{
      color: {COLOR_HIGHLIGHT};
      text-decoration: none;
    }}
    .button {{
      display: inline-block;
      background-color: {COLOR_PRIMARY};
      color: {COLOR_WHITE} !important;
      padding: 12px 24px;
      border-radius: 6px;
      text-decoration: none;
      font-weight: 600;
      margin: 20px 0;
      text-align: center;
    }}
    .highlight-box {{
      background-color: #EFF6FF;
      border-left: 4px solid {COLOR_PRIMARY};
      padding: 15px;
      margin: 20px 0;
      border-radius: 0 6px 6px 0;
    }}
  </style>
</head>
<body>
  <span style="display:none !important; visibility:hidden; opacity:0; color:transparent; height:0; width:0;">{preview_text}</span>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <img src="{LOGO_URL}" alt="AVDAN Logo" onerror="this.style.display='none'">
        <h1>AVDAN</h1>
      </div>
      <div class="content">
        {content_html}
      </div>
      <div class="footer">
        <p>&copy; 2026 AVDAN. All rights reserved.</p>
        <p>Questions? Write to <a href="mailto:{contact_email_for(role)}">{contact_email_for(role)}</a></p>
        <p>You received this email because you registered on avdanstore.com</p>
      </div>
    </div>
  </div>
</body>
</html>
"""

OTP_EMAIL_COPY: dict[str, tuple[str, str]] = {
    # purpose: (subject, sentence above the code)
    "verify_email": (
        "Verify your AVDAN Account",
        "Thank you for signing up on AVDAN. To complete your account registration, please verify your email address using the 6-digit verification code below:",
    ),
    "login": (
        "Your AVDAN sign-in code",
        "Use the 6-digit code below to sign in to your AVDAN account:",
    ),
    "reset_password": (
        "Your AVDAN password reset code",
        "We received a request to reset your AVDAN password. Enter the 6-digit code below to continue:",
    ),
    "delete_account": (
        "Confirm deleting your AVDAN account",
        "We received a request to delete your AVDAN account. If this was you, enter the 6-digit code below to confirm. If it was not you, ignore this email and your account stays as it is:",
    ),
}


def build_otp_email(
    name: str, otp: str, role: str | None = "customer", purpose: str = "verify_email"
) -> str:
    """Builds the emailed 6-digit code, worded for what the code is for."""
    name = html_escape(name or "there")
    intro = OTP_EMAIL_COPY.get(purpose, OTP_EMAIL_COPY["verify_email"])[1]
    content = f"""
    <h2 style="margin-top: 0; font-size: 20px; font-weight: 600;">Hello {name},</h2>
    <p>{intro}</p>
    
    <div style="text-align: center; margin: 30px 0;">
      <span style="display: inline-block; background-color: #F3F4F6; border: 2px dashed {COLOR_PRIMARY}; color: {COLOR_PRIMARY}; font-size: 32px; font-weight: 700; letter-spacing: 6px; padding: 12px 28px; border-radius: 8px;">
        {otp}
      </span>
    </div>
    
    <p style="color: #4B5563; font-size: 14px;">This code is valid for 10 minutes. If you did not request this code, please ignore this email or contact support if you have concerns.</p>
    """
    return _wrap_in_template(content, preview_text=f"Your AVDAN code is {otp}", role=role)

def build_password_reset_email(
    name: str, link: str, valid_minutes: int, role: str | None = "customer"
) -> str:
    """"Forgot password" email: a button to choose a new password."""
    who = html_escape(name or "there")
    safe_link = html_escape(link, quote=True)
    content = f"""
    <h2 style="margin-top: 0; font-size: 20px; font-weight: 600;">Hi {who},</h2>
    <p>We received a request to reset your AVDAN password. Use the button below to choose a new one.</p>

    <div style="text-align: center; margin: 30px 0;">
      <a href="{safe_link}" style="display: inline-block; background-color: {COLOR_PRIMARY}; color: {COLOR_WHITE}; text-decoration: none; font-weight: 600; padding: 14px 28px; border-radius: 8px;">Reset password</a>
    </div>

    <p style="color: #4B5563; font-size: 14px;">This link is valid for {valid_minutes} minutes and can be used once. If you didn't ask for this, you can ignore this email; your password stays the same.</p>
    <p style="color: #4B5563; font-size: 14px;">Button not working? Paste this address into your browser:<br>{safe_link}</p>
    """
    return _wrap_in_template(content, preview_text="Reset your AVDAN password", role=role)


_ROLE_LABELS = {
    "super_admin": "a super admin",
    "customer_service": "a customer service agent",
    "sales": "a member of the sales team",
    "logistics": "a member of the logistics team",
    "finance": "a member of the finance team",
    "marketing": "a member of the marketing team",
    "agent": "a hub agent",
    "rider": "a rider",
}


def build_invite_email(name: str, role: str, link: str, valid_hours: int) -> str:
    """Welcome email for an account an admin created: a button to set a password and sign in."""
    who = html_escape(name or "there")
    role_label = _ROLE_LABELS.get(role, "a team member")
    safe_link = html_escape(link, quote=True)
    content = f"""
    <h2 style="margin-top: 0; font-size: 20px; font-weight: 600;">Welcome to AVDAN, {who}!</h2>
    <p>An account has been created for you as {role_label}. To get started, create your password using the button below, then sign in.</p>

    <div style="text-align: center; margin: 30px 0;">
      <a href="{safe_link}" style="display: inline-block; background-color: {COLOR_PRIMARY}; color: {COLOR_WHITE}; text-decoration: none; font-weight: 600; padding: 14px 28px; border-radius: 8px;">Create your password</a>
    </div>

    <p style="color: #4B5563; font-size: 14px;">This link is valid for {valid_hours} hours and can be used once. If it has expired, ask your AVDAN administrator to send you a new one.</p>
    <p style="color: #4B5563; font-size: 14px;">Button not working? Paste this address into your browser:<br>{safe_link}</p>
    """
    return _wrap_in_template(content, preview_text="Create your AVDAN password", role=role)


def build_order_status_email(
    name: str, order_id: str, title: str, status_message: str, role: str | None = "customer"
) -> str:
    """Builds an HTML email for order status notifications."""
    content = f"""
    <h2 style="margin-top: 0; font-size: 20px; font-weight: 600;">Hi {name},</h2>
    <p>We are updating you on your order status:</p>
    
    <div class="highlight-box">
      <strong style="color: {COLOR_PRIMARY}; display: block; font-size: 16px; margin-bottom: 5px;">{title}</strong>
      <span>{status_message}</span>
    </div>
    
    <div style="margin-top: 20px;">
      <p style="margin: 5px 0; font-size: 14px; color: #4B5563;"><strong>Order ID:</strong> {order_id}</p>
    </div>
    
    <div style="text-align: center;">
      <a href="https://avdanstore.com/orders/{order_id}" class="button">Track Your Order</a>
    </div>
    """
    return _wrap_in_template(content, preview_text=f"Order Update: {title}", role=role)

def build_notice_email(name: str, heading: str, message: str, role: str | None = "vendor") -> str:
    """A short plain notice (heading + text, both escaped) with no button."""
    who = html_escape(name or "there")
    content = f"""
    <h2 style="margin-top: 0; font-size: 20px; font-weight: 600;">Hi {who},</h2>
    <div class="highlight-box">
      <strong style="display: block; font-size: 16px; margin-bottom: 5px;">{html_escape(heading)}</strong>
      <span>{html_escape(message).replace(chr(10), "<br>")}</span>
    </div>
    """
    return _wrap_in_template(content, preview_text=heading, role=role)


def build_vendor_message_email(name: str, message: str) -> str:
    """Email telling a vendor that AVDAN staff sent them a message (shown verbatim, escaped)."""
    who = html_escape(name or "there")
    text = html_escape(message).replace("\n", "<br>")
    content = f"""
    <h2 style="margin-top: 0; font-size: 20px; font-weight: 600;">Hi {who},</h2>
    <p>The AVDAN team sent you a message about your store:</p>
    <div class="highlight-box"><span>{text}</span></div>
    <div style="text-align: center;">
      <a href="https://vendor.avdanstore.com/messages" class="button">Reply to AVDAN</a>
    </div>
    """
    return _wrap_in_template(content, preview_text="A message from AVDAN", role="vendor")


def send_email_via_resend(
    to_email: str, subject: str, html_content: str, reply_to: str | None = None
) -> bool:
    """Invokes the Resend API client to deliver an email."""
    if not settings.resend_api_key:
        logger.warning("Resend API key is not configured. Email to %s suppressed.", to_email)
        return False
    try:
        payload: dict = {
            "from": settings.email_from,
            "to": to_email,
            "subject": subject,
            "html": html_content,
        }
        if reply_to:
            payload["reply_to"] = reply_to
        r = resend.Emails.send(payload)
        logger.info("Resend successfully sent email to %s: response id %s", to_email, r.get("id"))
        return True
    except Exception as e:
        logger.error("Failed to send email to %s via Resend: %s", to_email, e)
        return False

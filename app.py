from flask import Flask, render_template, request, flash, redirect, url_for
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
import secrets
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

from admin_routes import admin_bp
from supabase_client import get_supabase_config, is_supabase_configured

# Always load .env from the same folder as this script, regardless of working directory
load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env", override=True)

# Read credentials once at startup so they are always available
MY_EMAIL     = os.getenv("MY_EMAIL")
APP_PASSWORD = os.getenv("APP_PASSWORD")

app = Flask(__name__)
# Prefer FLASK_SECRET_KEY from .env; fall back safely for local dev
app.secret_key = os.getenv("FLASK_SECRET_KEY") or secrets.token_urlsafe(32)
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.getenv("VERCEL") == "1" or os.getenv("FLASK_ENV") == "production",
    PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
    MAX_CONTENT_LENGTH=25 * 1024 * 1024,  # 25 MB upload cap
)

app.register_blueprint(admin_bp)

@app.route("/")
def home():
    sb_url, sb_anon_key = get_supabase_config()
    return render_template(
        'index.html',
        supabase_url=sb_url if is_supabase_configured() else "",
        supabase_anon_key=sb_anon_key if is_supabase_configured() else "",
    )

@app.route("/about")
def about():
    return redirect(url_for('home') + '#about')

@app.route("/project")
def projects():
    return redirect(url_for('home') + '#projects')

@app.route('/pictures')
def pictures():
    sb_url, sb_anon_key = get_supabase_config()
    return render_template(
        "pictures.html",
        supabase_url=sb_url if is_supabase_configured() else "",
        supabase_anon_key=sb_anon_key if is_supabase_configured() else "",
    )

@app.route('/videos')
def videos():
    sb_url, sb_anon_key = get_supabase_config()
    return render_template(
        "videos.html",
        supabase_url=sb_url if is_supabase_configured() else "",
        supabase_anon_key=sb_anon_key if is_supabase_configured() else "",
    )

@app.route('/contact', methods=['GET', 'POST'])
def contact():
    if request.method == 'POST':
        name         = request.form.get('name')
        sender_email = request.form.get('email')
        message      = request.form.get('message')

        try:
            # Set up the email message
            msg = MIMEMultipart()
            msg['From']    = MY_EMAIL  # Using your email as the sender
            msg['To']      = MY_EMAIL  # Sending to yourself
            msg['Subject'] = f"New Portfolio Message from {name}"

            body = f"Name: {name}\nEmail: {sender_email}\n\nMessage:\n{message}"
            msg.attach(MIMEText(body, 'plain'))

            # Connect to Gmail SMTP Server
            server = smtplib.SMTP('smtp.gmail.com', 587)
            server.starttls()
            server.login(MY_EMAIL, APP_PASSWORD)
            server.send_message(msg)
            server.quit()

            flash("Awesome! Your message has been sent successfully. 🚀", "success")
        except Exception as e:
            flash("Oops! Something went wrong. Please check your App Password.", "danger")
            print(e)

        return redirect(url_for('home') + '#contact')

    return redirect(url_for('home') + '#contact')

if __name__ == '__main__':
    app.run(debug=True)
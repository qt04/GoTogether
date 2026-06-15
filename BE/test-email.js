/**
 * Test script for Email Notifications
 * Usage: node test-email.js
 */

const nodemailer = require('nodemailer');
require('dotenv').config();

async function testEmail() {
  try {
    // Create transporter
    const transporter = nodemailer.createTransport({
      host: process.env.MAIL_HOST,
      port: process.env.MAIL_PORT,
      secure: false,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASSWORD,
      },
    });

    // Test email
    const mailOptions = {
      from: process.env.MAIL_FROM,
      to: 'test@example.com', // Change to your test email
      subject: '🎉 Test Email Notification',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>Test Email</h2>
          <p>This is a test email from backend!</p>
          <p>If you receive this, email notification is working! ✅</p>
          <p>Sent at: ${new Date().toISOString()}</p>
        </div>
      `,
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully!');
    console.log('Message ID:', result.messageId);
  } catch (error) {
    console.error('❌ Failed to send email:', error);
  }
}

testEmail();

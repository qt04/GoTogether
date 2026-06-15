import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor(private configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('MAIL_HOST', { infer: true }),
      port: this.configService.get<number>('MAIL_PORT', { infer: true }),
      secure: false,
      auth: {
        user: this.configService.get<string>('MAIL_USER', { infer: true }),
        pass: this.configService.get<string>('MAIL_PASSWORD', { infer: true }),
      },
    });
  }

  async sendPasswordResetCode(email: string, code: string): Promise<void> {
    const mailOptions = {
      from: this.configService.get<string>('MAIL_FROM', { infer: true }),
      to: email,
      subject: 'Password Reset Code',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>Password Reset Request</h2>
          <p>You have requested to reset your password.</p>
          <p>Your password reset code is:</p>
          <h1 style="background-color: #f0f0f0; padding: 10px; display: inline-block; letter-spacing: 5px;">${code}</h1>
          <p>This code will expire in <strong>1 minute</strong>.</p>
          <p>If you did not request this, please ignore this email.</p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
    } catch (error) {
      console.error('Error sending email:', error);
      throw new Error('Failed to send password reset email');
    }
  }

  async sendTripInvitation(
    email: string,
    tripName: string,
    inviterName: string,
  ): Promise<void> {
    const mailOptions = {
      from: this.configService.get<string>('MAIL_FROM', { infer: true }),
      to: email,
      subject: `You're invited to join "${tripName}"`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>Trip Invitation</h2>
          <p>Hi there!</p>
          <p><strong>${inviterName}</strong> has invited you to join the trip <strong>"${tripName}"</strong>.</p>
          <p>Log in to your account to accept or decline this invitation.</p>
          <div style="margin-top: 20px; padding: 15px; background-color: #f5f5f5; border-radius: 5px;">
            <p style="margin: 0;"><strong>Trip:</strong> ${tripName}</p>
            <p style="margin: 5px 0 0 0;"><strong>Invited by:</strong> ${inviterName}</p>
          </div>
          <p style="margin-top: 20px;">We look forward to seeing you on this trip!</p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
    } catch (error) {
      console.error('Error sending trip invitation email:', error);
      throw new Error('Failed to send trip invitation email');
    }
  }
}

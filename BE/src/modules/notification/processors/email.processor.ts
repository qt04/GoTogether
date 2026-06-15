import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { EmailService } from '../../user/services/email.service';
import {
  NOTIFICATION_QUEUE,
  EmailJobData,
  NotificationJobType,
} from '../queues/notification.queue';

@Processor(NOTIFICATION_QUEUE)
export class EmailProcessor {
  constructor(private emailService: EmailService) {}

  @Process(NotificationJobType.SEND_EMAIL)
  async handleEmailJob(job: Job<EmailJobData>) {
    const { email, tripName, inviterName } = job.data;

    try {
      await this.emailService.sendTripInvitation(email, tripName, inviterName);
      console.log(`Email sent successfully to ${email}`);
    } catch (error) {
      console.error(`Failed to send email to ${email}:`, error);
      throw error; // Bull will retry based on configuration
    }
  }
}

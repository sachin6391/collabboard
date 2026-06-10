const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

const sendEmailNotification = async (to, subject, text) => {
  try {
    // Skip if email credentials not configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      console.log('Email not configured. Skipping notification.');
      return;
    }
    
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject,
      text,
      html: `<div style="font-family: Arial, sans-serif; padding: 20px;">
               <h2 style="color: #3B82F6;">CollabBoard Notification</h2>
               <p>${text}</p>
               <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 20px 0;">
               <p style="color: #6B7280; font-size: 12px;">This is an automated message from CollabBoard.</p>
             </div>`,
    });
    console.log('Email sent successfully');
  } catch (error) {
    console.error('Email sending failed:', error);
  }
};

const sendDeadlineReminder = async (task, assigneeEmail) => {
  const subject = `⚠️ Deadline Reminder: ${task.title}`;
  const text = `The task "${task.title}" is due on ${new Date(task.dueDate).toLocaleDateString()}. Please ensure it's completed on time.`;
  await sendEmailNotification(assigneeEmail, subject, text);
};

module.exports = { sendEmailNotification, sendDeadlineReminder };
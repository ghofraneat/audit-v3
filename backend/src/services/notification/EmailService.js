// src/services/notification/EmailService.js

module.exports = {
  async sendMail({ to, subject, html }) {
    console.log('📧 Email simulé');
    console.log('To:', to);
    console.log('Subject:', subject);
    console.log('HTML:', html);

    return true;
  }
};

const logger = require('../utils/logger');

class SmsService {
  async sendOtp(mobileNumber, otp) {
    // TODO: Replace with real SMS provider (e.g. Twilio, AWS SNS, MSG91)
    logger.info('SMS OTP sent (mock)', { mobileNumber, otp });
    return { success: true, mobileNumber };
  }
}

module.exports = new SmsService();

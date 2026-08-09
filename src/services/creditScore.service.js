const customerRepo = require('../repositories/customer.repository');
const lendRepo = require('../repositories/lend.repository');
const { MESSAGES, HTTP_STATUS, CREDIT_SCORE, AUTH } = require('../utils/constants');

const STATIC_OTP = AUTH.STATIC_OTP;

const requestOtp = async (mobileNumber) => {
  let customer = await customerRepo.findByPrimaryMobile(mobileNumber);
  if (!customer) {
    // Create minimal customer record — full details filled on lend creation
    customer = await customerRepo.create({
      name: 'Unknown',
      aadhaarNumber: '000000000000',
      mobileNumbers: [{ number: mobileNumber, isPrimary: true }],
    });
  }
  await customerRepo.updateOtp(customer._id, STATIC_OTP, null);
  return { message: MESSAGES.CREDIT_SCORE_OTP_SENT, mobileNumber };
};

const verifyOtp = async (mobileNumber, otp) => {
  const customer = await customerRepo.findByPrimaryMobile(mobileNumber);
  if (!customer) {
    const err = new Error(MESSAGES.CUSTOMER_NOT_FOUND);
    err.status = HTTP_STATUS.NOT_FOUND;
    throw err;
  }

  if (customer.otp.code !== otp) {
    const err = new Error(MESSAGES.INVALID_OTP);
    err.status = HTTP_STATUS.BAD_REQUEST;
    throw err;
  }

  await customerRepo.setVerified(customer._id);

  const lends = await lendRepo.findByCustomerId(customer._id);
  const totalLend = lends.length;
  const completed = lends.filter((l) => l.status === 'completed').length;
  const overdue = lends.filter((l) => l.status === 'overdue').length;
  const pending = lends.filter((l) => l.status === 'pending').length;

  const { BASE_SCORE, COMPLETED_BONUS, OVERDUE_PENALTY } = CREDIT_SCORE;
  const creditScore = totalLend === 0
    ? BASE_SCORE
    : Math.min(100, Math.max(0, BASE_SCORE + completed * COMPLETED_BONUS - overdue * OVERDUE_PENALTY));

  const { label: scoreLabel } = CREDIT_SCORE.SCORE_LABELS.find(
    (r) => creditScore >= r.min && creditScore <= r.max
  );

  const lendBreakdown = CREDIT_SCORE.LEND_BREAKDOWN_RANGES.map(({ label, min, max }) => ({
    label,
    count: lends.filter((l) => l.lendAmount >= min && l.lendAmount <= max).length,
  }));

  return {
    message: MESSAGES.CREDIT_SCORE_OTP_VERIFIED,
    customer: {
      name: customer.name,
      mobileNumbers: customer.mobileNumbers,
      aadhaarNumber: customer.aadhaarNumber,
    },
    creditScore,
    scoreLabel,
    totalLend,
    completed,
    pending,
    overdue,
    lendBreakdown,
  };
};

module.exports = { requestOtp, verifyOtp };

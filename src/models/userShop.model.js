const mongoose = require('mongoose');

const userShopSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userShopSchema.index({ userId: 1, shopId: 1 }, { unique: true });
userShopSchema.index({ userId: 1, isActive: 1 });

module.exports = mongoose.model('UserShop', userShopSchema);

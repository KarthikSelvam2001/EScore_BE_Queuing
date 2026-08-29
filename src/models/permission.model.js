const mongoose = require('mongoose');

const permissionSchema = new mongoose.Schema(
  {
    module: { type: String, required: true, trim: true, lowercase: true },
    action: { type: String, required: true, trim: true, lowercase: true },
    permissionCode: { type: String, unique: true, trim: true, lowercase: true },
    description: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

permissionSchema.index({ permissionCode: 1 });
permissionSchema.index({ module: 1, action: 1 });

// Auto-generate permissionCode from module.action
permissionSchema.pre('save', function () {
  if (!this.permissionCode) {
    this.permissionCode = `${this.module}.${this.action}`;
  }
});

// Also handle insertMany via pre-processing in constants (permissionCode set there)
permissionSchema.pre('insertMany', function (next, docs) {
  docs.forEach((doc) => {
    if (!doc.permissionCode) {
      doc.permissionCode = `${doc.module}.${doc.action}`;
    }
  });
  next();
});

module.exports = mongoose.model('Permission', permissionSchema);

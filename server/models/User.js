const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    unique: true,
    trim: true,
    lowercase: true,
  },
  company: {
    type: String,
  },
  firstName: {
    type: String,
    required: true,
  },
  lastName: {
    type: String,
    required: true,
  },
  mobile: {
    type: String,
  },
  password: {
    type: String,
    minlength: 8,
  },
  countryCode: {
    type: String,
    default: "+1", // Default country code
  },
  googleId: {
    type: String,
  },
  telegramId: {
    type: String,
  },
  linkedInId: {
    type: String,
  },
  profilePicture: {
    type: String,
  },
  credits: {
    emailCredits: {
      freeBalance: {
        type: Number,
        default: 100,
        min: [0, "Free credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      purchasedBalance: {
        type: Number,
        default: 0,
        min: [0, "Purchased credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      current: {
        type: Number,
        default: 0,
        min: [0, "Credit balance cannot be negative"],
      },
      max: {
        type: Number,
        default: 100,
      },
    },
    phoneCredits: {
      freeBalance: {
        type: Number,
        default: 30,
        min: [0, "Free credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      purchasedBalance: {
        type: Number,
        default: 0,
        min: [0, "Purchased credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      current: {
        type: Number,
        default: 0,
        min: [0, "Credit balance cannot be negative"],
      },
      max: {
        type: Number,
        default: 30,
      },
    },
    verificationCredits: {
      freeBalance: {
        type: Number,
        default: 50,
        min: [0, "Free credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      purchasedBalance: {
        type: Number,
        default: 0,
        min: [0, "Purchased credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      current: {
        type: Number,
        default: 0,
        min: [0, "Credit balance cannot be negative"],
      },
      max: {
        type: Number,
        default: 50,
      },
    },
    exportCredits: {
      freeBalance: {
        type: Number,
        default: 0,
        min: [0, "Free credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      purchasedBalance: {
        type: Number,
        default: 0,
        min: [0, "Purchased credit balance cannot be negative"],
        validate: {
          validator: Number.isInteger,
          message: "{VALUE} is not an integer value"
        }
      },
      current: {
        type: Number,
        default: 0,
        min: [0, "Credit balance cannot be negative"],
      },
      max: {
        type: Number,
        default: 30,
      },
    },
  },
  plan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Plan",
    required: true,
  },
  subscription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Subscription",
  },

  token: {
    type: String,
    default: null,
  },
  role: {
    type: String,
    default: "user", // or define your roles here
  },
  isBlocked: {
    type: Boolean,
    default: false
  },
  isVerified: {
    type: Boolean,
    default: true // Default to true for existing users, set to false explicitly for new signups
  },
  verificationOTP: {
    type: String,
    default: null
  },
  otpExpires: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Virtual property to get total credits (free + purchased + legacy current for backward compatibility)
userSchema.virtual('credits.emailCredits.total').get(function() {
  const free = this.credits?.emailCredits?.freeBalance || 0;
  const purchased = this.credits?.emailCredits?.purchasedBalance || 0;
  const legacy = this.credits?.emailCredits?.current || 0;
  return free + purchased + legacy;
});

userSchema.virtual('credits.phoneCredits.total').get(function() {
  const free = this.credits?.phoneCredits?.freeBalance || 0;
  const purchased = this.credits?.phoneCredits?.purchasedBalance || 0;
  const legacy = this.credits?.phoneCredits?.current || 0;
  return free + purchased + legacy;
});

userSchema.virtual('credits.verificationCredits.total').get(function() {
  const free = this.credits?.verificationCredits?.freeBalance || 0;
  const purchased = this.credits?.verificationCredits?.purchasedBalance || 0;
  const legacy = this.credits?.verificationCredits?.current || 0;
  return free + purchased + legacy;
});

userSchema.virtual('credits.exportCredits.total').get(function() {
  const free = this.credits?.exportCredits?.freeBalance || 0;
  const purchased = this.credits?.exportCredits?.purchasedBalance || 0;
  const legacy = this.credits?.exportCredits?.current || 0;
  return free + purchased + legacy;
});

// Ensure virtuals are included in JSON output
userSchema.set('toJSON', { virtuals: true });
userSchema.set('toObject', { virtuals: true });

const User = mongoose.model("User", userSchema);
module.exports = User;

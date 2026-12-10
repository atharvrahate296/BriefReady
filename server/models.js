import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' }
  },
  { timestamps: true }
);

const BriefRecordSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectTitle: { type: String, required: true, trim: true, maxlength: 200 },
    rawPrompt: { type: String, required: true, maxlength: 25000 },
    domains: { type: [String], default: ['general'] },
    targetDeadline: { type: String, default: 'To be confirmed' },
    budget: { type: String, default: 'To be confirmed' },
    definitionOfDone: { type: String, default: 'To be confirmed' },
    counts: {
      confirmed: { type: Number, default: 0 },
      unclear: { type: Number, default: 0 },
      missing: { type: Number, default: 0 },
      userConfirmed: { type: Number, default: 0 }
    },
    confirmedSummary: { type: [String], default: [] },
    questions: { type: [String], default: [] },
    assumptionLedger: {
      type: [
        {
          field: String,
          value: String,
          reason: String,
          timestamp: String
        }
      ],
      default: []
    }
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const BriefRecordModel =
  mongoose.models.BriefRecord || mongoose.model('BriefRecord', BriefRecordSchema);

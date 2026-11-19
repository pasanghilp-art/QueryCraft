import mongoose from 'mongoose';

const responseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    surveyId: { type: String, required: true, index: true },
    submittedAt: { type: Date, required: true, default: Date.now },
    answers: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { versionKey: false }
);

export default mongoose.model('Response', responseSchema);
import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ['text', 'single', 'multi', 'rating'], required: true },
    label: { type: String, required: true },
    required: { type: Boolean, required: true },
    options: { type: [optionSchema], default: undefined },
    condition: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const surveySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', required: true },
    questions: { type: [questionSchema], required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Survey', surveySchema);
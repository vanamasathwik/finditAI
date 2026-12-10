import mongoose from 'mongoose';

const institutionSchema = new mongoose.Schema(
  {
    institutionId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    domain: { type: String, required: true },
    campusLocations: {
      type: [String],
      default: [
        'Central Library',
        'Computer Science Block',
        'Student Union Cafeteria',
        'Engineering Auditorium',
        'Main Security Gate',
        'Sports Complex',
        'Hostel Block A',
        'Science Lab Building',
      ],
    },
    collectionPoints: {
      type: [String],
      default: [
        'Main Security Desk (Gate 1)',
        'Central Library Lost & Found Counter',
        'Student Affairs Office (Admin Block)',
      ],
    },
    matchingWeights: {
      imageSimilarity: { type: Number, default: 0.35 },
      textSimilarity: { type: Number, default: 0.25 },
      attributeSimilarity: { type: Number, default: 0.2 },
      locationScore: { type: Number, default: 0.1 },
      timeScore: { type: Number, default: 0.1 },
    },
    minMatchThreshold: { type: Number, default: 50 },
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Institution', institutionSchema);


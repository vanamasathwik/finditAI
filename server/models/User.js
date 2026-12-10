import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, default: () => `USR-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    studentId: { type: String, required: true, trim: true, index: true },
    department: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['student_faculty', 'campus_admin', 'super_admin'],
      default: 'student_faculty',
      index: true,
    },
    institutionId: { type: String, default: 'INST-CAMPUS-01', index: true },
    passwordHash: { type: String, required: true, select: false },
    language: { type: String, enum: ['en', 'hi', 'te'], default: 'en' },
    isActive: { type: Boolean, default: true },
    resetToken: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    _id: this._id,
    userId: this.userId,
    fullName: this.fullName,
    email: this.email,
    studentId: this.studentId,
    department: this.department,
    phone: this.phone,
    role: this.role,
    institutionId: this.institutionId,
    language: this.language,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);


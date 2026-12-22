import mongoose from 'mongoose';

const collegeSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  code: { type: String, required: true },
  location: { type: String, required: true },
  established: { type: Number, default: null },
  adminEmail: { type: String, default: '' },
  departments: [{ type: String }]
});

export default mongoose.model('College', collegeSchema);

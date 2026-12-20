import { Schema } from 'mongoose'

export const userSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
  },
  { versionKey: false },
)

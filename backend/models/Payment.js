import { Schema } from 'mongoose'
import { randomUUID } from 'node:crypto'

export const paymentSchema = new Schema(
  {
    id: { type: String, required: true, default: () => randomUUID() },
    from: { type: String, required: true, ref: 'User' },
    to: { type: String, required: true, ref: 'User' },
    amount: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { _id: false, id: false },
)

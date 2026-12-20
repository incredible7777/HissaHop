import { Schema } from 'mongoose'
import { randomUUID } from 'node:crypto'

// Keep the string IDs used by existing groups. Expenses live inside the group.
export const expenseSchema = new Schema(
  {
    id: { type: String, required: true, default: () => randomUUID() },
    description: { type: String, required: true, trim: true, maxlength: 100 },
    amount: { type: Number, required: true, min: 100, max: 10000000, validate: Number.isSafeInteger },
    paidBy: { type: String, required: true, ref: 'User' },
    createdAt: { type: Date, default: Date.now, immutable: true },
    editedAt: Date,
  },
  { _id: false, id: false },
)

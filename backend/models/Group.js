import { Schema } from 'mongoose'
import { randomUUID } from 'node:crypto'
import { expenseSchema } from './Expense.js'
import { paymentSchema } from './Payment.js'

export const covers = ['coast', 'city', 'hills']
export const groupSchema = new Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    name: { type: String, trim: true, required: true, maxlength: 60 },
    cover: { type: String, enum: covers, default: 'coast', required: true },
    memberIds: {
      type: [{ type: String, ref: 'User' }],
      immutable: true,
      validate: (ids) => ids.length >= 2 && new Set(ids).size === ids.length,
    },
    expenses: [expenseSchema],
    payments: [paymentSchema],
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: 'revision', optimisticConcurrency: true },
)

groupSchema.index({ memberIds: 1, updatedAt: -1 })

import { Router } from 'express'
import { requireLogin, requireMember } from '../middleware/auth.js'
import * as groups from '../controllers/groups.js'

const router = Router()
router.use(requireLogin)
router.get('/', groups.list)
router.post('/', groups.create)
router.use('/:id', requireMember)
router.get('/:id', groups.show)
router.patch('/:id', groups.editGroup)
router.delete('/:id', groups.removeGroup)
router.post('/:id/expenses', groups.saveExpense)
router.patch('/:id/expenses/:expenseId', groups.saveExpense)
router.delete('/:id/expenses/:expenseId', groups.removeExpense)
router.post('/:id/payments', groups.recordPayment)
export default router

// routes/employees.js
const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');
const { listEmployees, getActiveTickets, listDepartments, getEmployee, createEmployee, updateEmployee, deactivateEmployee } = require('../controllers/employeeController');

router.use(authenticate, requireAdmin);

// NOTE: Specific paths must come BEFORE parameterized paths
router.get('/active-tickets', getActiveTickets);       // GET /api/employees/active-tickets
router.get('/departments/list', listDepartments);      // GET /api/employees/departments/list
router.get('/', listEmployees);                        // GET /api/employees
router.get('/:id', getEmployee);                       // GET /api/employees/:id
router.post('/', createEmployee);                      // POST /api/employees
router.put('/:id', updateEmployee);                    // PUT /api/employees/:id
router.delete('/:id', deactivateEmployee);             // DELETE /api/employees/:id

module.exports = router;

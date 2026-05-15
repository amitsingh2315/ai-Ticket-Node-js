// routes/analytics.js
const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');
const { getOverview, getDepartmentLoad, getTopCategories, getSeverityDistribution, getResolutionTrend, getEmployeePerformance } = require('../controllers/analyticsController');

router.use(authenticate, requireAdmin);

router.get('/overview', getOverview);
router.get('/department-load', getDepartmentLoad);
router.get('/top-categories', getTopCategories);
router.get('/severity-distribution', getSeverityDistribution);
router.get('/resolution-trend', getResolutionTrend);
router.get('/employee-performance', getEmployeePerformance);

module.exports = router;

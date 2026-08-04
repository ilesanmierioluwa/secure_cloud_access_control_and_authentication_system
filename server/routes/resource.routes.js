const router = require('express').Router();
const resourceController = require('../controllers/resourceController');
const authenticateJWT = require('../middlewares/authenticateJWT');
const requirePermission = require('../middlewares/requirePermission');

router.use(authenticateJWT);

router.get(
  '/',
  requirePermission('resource.read.own'),
  resourceController.listResources
);

router.get(
  '/:id',
  requirePermission('resource.read.own'),
  resourceController.getResourceById
);

module.exports = router;

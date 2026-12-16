var express = require('express');
var mongoose = require('mongoose');
var router = express.Router();

var vehiclesRouter = require('./vehiclesRouter');
var providerRouter = require('./providerRouter');
var userRouter = require('./userRouter');
var addVehicleRouter = require('./addvehicle');
var adminRouter = require('./adminRouter');
var paymentRouter = require('./paymentRouter');

router.use("/user", userRouter);
router.use('/vehicles', vehiclesRouter);
router.use('/provider', providerRouter);
router.use('/addvehicle', addVehicleRouter);
router.use('/admin', adminRouter);
router.use('/payment', paymentRouter);

router.get("/", (req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
        message: "Renify API is running",
        status: dbConnected ? "ok" : "degraded",
        database: dbConnected ? "connected" : "disconnected",
    });
});

module.exports = router;

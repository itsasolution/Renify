var express = require('express');
var router = express.Router();

var vehiclesRouter = require('./vehiclesRouter');
var providerRouter = require('./providerRouter');
var userRouter = require('./userRouter');
var addVehicleRouter = require('./addvehicle');

router.use("/user", userRouter);
router.use('/vehicles', vehiclesRouter);
router.use('/provider', providerRouter);
router.use('/addvehicle', addVehicleRouter);

router.get("/", (req, res) => {
    res.status(200).json({ message: "Renify API is running" });
});

module.exports = router;

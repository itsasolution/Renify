var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
require('dotenv').config();

const connectDB = require('./config/db');
var indexRouter = require('./routes/index');
const cors = require('cors');
const helmet = require('helmet');

var app = express();

app.set('trust proxy', 1);
app.use(helmet());

// Connect to MongoDB once at startup — not during isolated unit tests
if (process.env.NODE_ENV !== 'test') {
    connectDB();
}

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'https://renify.vercel.app';
app.use(cors({
    origin: FRONTEND_ORIGIN,
    credentials: true
}));

app.use(logger('dev'));
app.use(express.json({
    verify: (req, _res, buf) => {
        req.rawBody = buf;
    },
}));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', indexRouter);

// catch 404 and forward to error handler
app.use(function (req, res, next) {
    next(createError(404));
});

// error handler
app.use(function (err, req, res, next) {
    res.locals.message = err.message;
    res.locals.error = req.app.get('env') === 'development' ? err : {};
    res.status(err.status || 500);
    res.render('error');
});

// Only bind a port when run directly (not imported by Vercel serverless)
if (require.main === module) {
    const port = process.env.PORT || 4000;
    app.listen(port, () => {
        console.log(`App listening on port ${port}`);
    });
}

module.exports = app;

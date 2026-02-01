// src/middleware/validation.js
const Joi = require('joi');

const schemas = {
  meterTelemetry: Joi.object({
    meterId: Joi.string().required().min(1).max(100),
    kwhConsumedAc: Joi.number().required().min(0).max(1000),
    voltage: Joi.number().required().min(0).max(1000),
    timestamp: Joi.date().iso().required()
  }),

  vehicleTelemetry: Joi.object({
    vehicleId: Joi.string().required().min(1).max(100),
    soc: Joi.number().required().min(0).max(100),
    kwhDeliveredDc: Joi.number().required().min(0).max(1000),
    batteryTemp: Joi.number().required().min(-50).max(100),
    timestamp: Joi.date().iso().required()
  }),

  analyticsQuery: Joi.object({
    days: Joi.number().integer().min(1).max(365).default(1),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso()
  })
};

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body || req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map(detail => detail.message)
      });
    }
    
    // Replace request data with validated data
    if (req.body) req.body = value;
    if (req.query) req.query = value;
    
    next();
  };
}

module.exports = {
  schemas,
  validate
};
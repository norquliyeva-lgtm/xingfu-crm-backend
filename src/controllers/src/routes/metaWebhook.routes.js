"use strict";
const express = require("express");
const metaWebhookController = require("../controllers/metaWebhook.controller");

const router = express.Router();

router.get("/", metaWebhookController.verifySubscription);
router.post("/", metaWebhookController.receiveNotification);

module.exports = router;

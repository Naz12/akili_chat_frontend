#!/bin/bash

# Script to restart akili-frontend service and check status

SERVICE_NAME="akili-frontend.service"

echo "Restarting $SERVICE_NAME..."
sudo systemctl restart $SERVICE_NAME

if [ $? -eq 0 ]; then
    echo ""
    echo "Service restarted successfully!"
    echo ""
    echo "Checking service status..."
    echo "=========================================="
    sudo systemctl status $SERVICE_NAME
else
    echo "Failed to restart service!"
    exit 1
fi


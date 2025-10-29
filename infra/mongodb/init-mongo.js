// MongoDB initialization script
// This script runs when the MongoDB container starts for the first time

// Switch to the dataiq database
db = db.getSiblingDB('dataiq');

// Create collections with indexes
db.createCollection('users');
db.createCollection('projects');
db.createCollection('datasets');

// Create indexes for better performance
db.users.createIndex({ "email": 1 }, { unique: true });
db.users.createIndex({ "username": 1 }, { unique: true });
db.projects.createIndex({ "owner": 1 });
db.projects.createIndex({ "name": 1 });
db.datasets.createIndex({ "project": 1 });
db.datasets.createIndex({ "uploaded_by": 1 });
db.datasets.createIndex({ "status": 1 });

print('DataIQ database initialized successfully');

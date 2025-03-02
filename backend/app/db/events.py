from beanie import init_beanie
from fastapi import FastAPI
from loguru import logger
import app.models.domain as domain

from app.core.settings.app import AppSettings
from motor.motor_asyncio import AsyncIOMotorClient

mongodb_client = None

async def connect_to_db(app: FastAPI, settings: AppSettings) -> None:
    global mongodb_client
    if not mongodb_client:
        logger.info("Connecting to MongoDB")
        logger.info(f"database_url = {settings.database_url}")
        mongodb_client = AsyncIOMotorClient(settings.database_url)
        db = mongodb_client.get_database(settings.database_name)
        logger.info(f"MongoDB db = {db}")
        app.state.mongodb_client = mongodb_client
        app.state.mongodb = db
        await init_beanie(
            database=db,
            document_models=domain.__all__,  # Import all Beanie models
        )
        logger.info("Connection established")
    

async def close_db_connection(app: FastAPI) -> None:
    global mongodb_client

    if mongodb_client:
        logger.info("Closing MongoDB connection")
        mongodb_client.close()
        mongodb_client = None
        logger.info("MongoDB connection closed")

from typing import Dict
from fastapi import HTTPException
from loguru import logger
from app.models.domain.urls import Urls
from app.services.short_urls import base62_encode, check_valid_url


class ShortUrlsRepository:
    async def get_url(self, short_url: str):
        return await Urls.find_one(Urls.short_url == short_url)

    async def create_short_url(self, long_url: str):
        valid_url = check_valid_url(long_url)
        if valid_url:
            existing_long_url = await Urls.find_one(Urls.long_url == long_url)
            if existing_long_url:
                return existing_long_url
            else:
                url = Urls(long_url=long_url, short_url="")
                url_data = await url.insert()
                logger.info(f"url data id === {url_data.id}")
                if url_data and url_data.id:
                    url_id = str(url_data.id)
                    short_url = base62_encode(url_id)
                    updated_data: Dict[str, str] = {"short_url": short_url}  # Use a dictionary for updated data

                    # Use Beanie's update_many or find_one with $set
                    result = await Urls.find_one(Urls.long_url == long_url).update({"$set": updated_data}) 

                    # Fetch the updated user
                    if result.modified_count > 0:
                        return await Urls.find_one(Urls.long_url == long_url)
                    return None
                else:
                    raise HTTPException(status_code=404, detail="Url not found")
        else:
            raise HTTPException(status_code=400, detail="Enter valid url")
        

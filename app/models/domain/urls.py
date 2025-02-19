from typing import Optional
from beanie import Document, PydanticObjectId


class Urls(Document):
    short_url: Optional[str]
    long_url: Optional[str]

    class Settings:
        collection_name = "urls"

    class Config:
        json_encoders = {PydanticObjectId: str}
        use_cache = True
        orm_mode = True
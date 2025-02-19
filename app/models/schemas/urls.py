from pydantic import BaseModel


class UrlsRequest(BaseModel):
    long_url: str

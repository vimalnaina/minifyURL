FROM public.ecr.aws/lambda/python:3.9
WORKDIR /var/task
COPY ./app ./app
COPY ./requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r ./requirements.txt --target "/var/task"
CMD ["app.main.handler"]
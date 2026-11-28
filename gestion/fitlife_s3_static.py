from pathlib import PurePosixPath

import boto3
from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse
from django.views.decorators.http import require_safe


@require_safe
def recurso_estatico_s3(request, ruta):
    partes = PurePosixPath(ruta).parts
    if not partes or any(parte in (".", "..") for parte in partes):
        raise Http404("Recurso no encontrado")

    clave = "static/" + "/".join(partes)
    s3 = boto3.client("s3", region_name=settings.AWS_S3_REGION_NAME)

    try:
        objeto = s3.get_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=clave,
            ExpectedBucketOwner="753350049938",
        )
    except ClientError as error:
        codigo = error.response.get("Error", {}).get("Code", "")
        if codigo in ("404", "NoSuchKey", "NotFound"):
            raise Http404("Recurso no encontrado")
        return HttpResponse("Recurso no disponible", status=502)
    except BotoCoreError:
        return HttpResponse("Recurso no disponible", status=502)

    respuesta = FileResponse(
        objeto["Body"],
        content_type=objeto.get("ContentType", "application/octet-stream"),
    )
    respuesta["Cache-Control"] = "public, max-age=3600"
    respuesta["X-Content-Type-Options"] = "nosniff"
    return respuesta
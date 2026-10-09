from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    # The studio is the homepage.
    path("", include("studio.urls")),
]

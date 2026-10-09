from django.urls import path

from . import views

app_name = "studio"

urlpatterns = [
    path("", views.landing, name="landing"),
    path("ask/", views.ask, name="ask"),
    path("inquiry/", views.inquiry, name="inquiry"),
]

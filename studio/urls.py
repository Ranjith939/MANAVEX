from django.urls import path

from . import views

app_name = "studio"

urlpatterns = [
    path("", views.landing, name="landing"),
    path("ask/", views.ask, name="ask"),
    path("inquiry/", views.inquiry, name="inquiry"),
    path("robots.txt", views.robots_txt, name="robots"),
    path("sitemap.xml", views.sitemap_xml, name="sitemap"),
]

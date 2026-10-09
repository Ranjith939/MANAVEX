from django.contrib import admin

from .models import Inquiry


@admin.register(Inquiry)
class InquiryAdmin(admin.ModelAdmin):
    list_display = ("created_at", "name", "email", "company", "kind", "handled")
    list_filter = ("handled", "kind")
    list_editable = ("handled",)
    search_fields = ("name", "email", "company", "message")
    readonly_fields = ("name", "email", "company", "kind", "message", "created_at")

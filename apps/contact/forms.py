from django import forms

from apps.contact.models import ContactMessage


class ContactForm(forms.ModelForm):
    name = forms.CharField(max_length=100, error_messages={
        'required': 'Write your name.',
        'max_length': 'The name is longer than 100 characters.',
    })
    email = forms.EmailField(max_length=150, error_messages={
        'required': 'Write your email.',
        'invalid': 'Check the email address.',
        'max_length': 'The email is longer than 150 characters.',
    })
    message = forms.CharField(max_length=5000, error_messages={
        'required': 'Write a message.',
        'max_length': 'The message is longer than 5,000 characters.',
    })
    # People don't see this field. Programs that fill in every field do.
    website = forms.CharField(required=False)

    class Meta:
        model = ContactMessage
        fields = ['name', 'email', 'message']

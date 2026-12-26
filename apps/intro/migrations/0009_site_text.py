from django.db import migrations


class Migration(migrations.Migration):
    """Give the model a clear name and drop three pictures that no page ever used."""

    dependencies = [('intro', '0008_alter_intro_icon')]

    operations = [
        migrations.RenameModel(old_name='intro', new_name='SiteText'),
        migrations.AlterModelOptions(
            name='sitetext',
            options={'verbose_name': 'Site Text', 'verbose_name_plural': 'Site Text'},
        ),
        migrations.RemoveField(model_name='sitetext', name='image'),
        migrations.RemoveField(model_name='sitetext', name='Image1'),
        migrations.RemoveField(model_name='sitetext', name='icon'),
    ]

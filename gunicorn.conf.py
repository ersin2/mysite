"""Gunicorn settings. The proxy in front of it is the only client."""
bind = '0.0.0.0:8000'
workers = 2
threads = 4
timeout = 30
max_requests = 1000
max_requests_jitter = 100
limit_request_line = 2048
limit_request_fields = 50
limit_request_field_size = 4096
worker_tmp_dir = '/dev/shm'
control_socket_disable = True
errorlog = '-'

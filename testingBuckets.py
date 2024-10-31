from google.cloud import storage

# Initialize the storage client
storage_client = storage.Client()
buckets = storage_client.list_buckets()

print("Buckets available:")
for bucket in buckets:
    print(bucket.name)

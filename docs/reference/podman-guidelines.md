# Podman Guidelines

## Podman

> podman machine init           # one-time (only first start)
> podman machine start          # each boot (or set it to autostart)
> podman version                # sanity check
> podman stop                   # to stop podman

> podman ps   # find the specorigin-* container id

## SpecOrigin Container

> ./containers/specorigin build     # to build the container
> ./containers/specorigin shell     # to start the container

**Sandbox testing with** `--spor` 
Assign the folder `spor` to folder `~/vsc-projects/ai-space`:

> ./containers/specorigin --spor ~/vsc-projects/ai-space shell

### References
containers/README.md
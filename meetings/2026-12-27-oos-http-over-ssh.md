# OOS Technical Notes — HTTP over SSH

**Date:** December 27, 2026  
**Topic:** Using SSH tunnels to reach HTTP services on OOS nodes

## Core question

Can HTTP requests be made through an established SSH tunnel?

**Yes.** SSH port forwarding transports TCP traffic, including HTTP and HTTPS, through an encrypted connection.

This allows an OOS to communicate with services on connected nodes without exposing each service directly to the public network.

## 1. Local port forwarding

Expose a remote service through a local listening port.

```bash
ssh -N -L 127.0.0.1:8080:localhost:3000 user@remote-node
```

Make a request from the local machine:

```bash
curl http://127.0.0.1:8080/api/status
```

Traffic flows as follows:

```text
Local HTTP client
    -> Local port 8080
    -> Encrypted SSH tunnel
    -> Remote node port 3000
    -> HTTP service
```

The remote service can listen on its own loopback interface; it does not need a publicly accessible HTTP port.

## 2. Dynamic forwarding (SOCKS proxy)

Use an SSH tunnel as a general-purpose TCP proxy to reach multiple destinations accessible from a remote node.

```bash
ssh -N -D 127.0.0.1:1080 user@remote-node
```

Make an HTTP request using the proxy:

```bash
curl --proxy socks5h://127.0.0.1:1080 http://internal-service:3000
```

The `socks5h` scheme delegates hostname resolution to the proxy side.

This approach avoids creating a separate local forwarding rule for every destination.

## 3. Reverse port forwarding

Allow the remote node to reach a service running on the machine initiating the SSH connection.

```bash
ssh -N -R 127.0.0.1:8080:localhost:3000 user@remote-node
```

From the remote node:

```bash
curl http://127.0.0.1:8080/api/status
```

Traffic flows from the remote listening port through SSH to the initiating machine's local HTTP service.

Reverse forwarding may be useful when a node can initiate outbound connections but cannot readily receive inbound connections.

## Forwarding comparison

| Method | Direction | Potential use |
| --- | --- | --- |
| Local forwarding | Local client to remote service | Access a specific node API |
| Dynamic forwarding | Local client to destinations reachable through the remote node | Route requests to multiple services |
| Reverse forwarding | Remote client to initiating machine's service | Make a node service reachable through an outbound SSH connection |

## Implications for the Organization Operating System

SSH could serve as one transport option for communication between authorized OOS nodes.

An OOS could potentially:

- Maintain SSH connections to nodes.
- Route HTTP API requests through those connections.
- Access private node services without publishing their HTTP ports.
- Select forwarding strategies based on network topology and connectivity.
- Keep the application protocol independent of the transport mechanism.

```text
OOS request router
    |
    +-- SSH connection -> Node A -> HTTP API
    +-- SSH connection -> Node B -> HTTP API
    +-- SSH connection -> Node C -> HTTP API
```

## Implementation considerations

- Bind forwarding listeners to loopback unless wider access is explicitly required.
- Authenticate nodes and verify SSH host keys.
- Restrict forwarding permissions and permitted destinations according to node roles.
- Maintain application-level authentication and authorization where required; a tunnel alone does not establish which HTTP operations a caller is allowed to perform.
- Handle tunnel lifecycle, reconnection, timeouts, and concurrent requests.
- Remember that SSH encrypts the tunneled segment; HTTPS may still be needed for end-to-end protection beyond that segment.

These are proposed considerations, not decisions about the existing OOS implementation.

## Key takeaway

**SSH can provide encrypted transport between connected nodes while HTTP remains the application-level protocol.**

The approach could allow the OOS to expose and consume node capabilities through HTTP APIs while abstracting away direct network reachability. SSH is a candidate transport, not a requirement or a final architecture decision.

---

*Source: Follow-up discussion about HTTP over SSH. Examples use illustrative hostnames, ports, and API paths; they have not been tested against the existing OOS.*

//import node module libraries
import { Row, Col, Card, Form, Button, Image, Alert } from "react-bootstrap";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import axios from "axios";

//import custom hook
import { useMounted } from "hooks/useMounted";
import { login } from "services/auth";
import { isAuthenticated } from "services/authStorage";

const SignIn = () => {
  const hasMounted = useMounted();
  const navigate = useNavigate();
  const location = useLocation();

  const fromPathname = useMemo(() => {
    const state = location.state;
    if (
      state &&
      typeof state === "object" &&
      "from" in state &&
      state.from &&
      typeof state.from === "object" &&
      "pathname" in state.from &&
      typeof state.from.pathname === "string"
    ) {
      return state.from.pathname;
    }
    return "/";
  }, [location.state]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated()) {
      navigate(fromPathname, { replace: true });
    }
  }, [fromPathname, navigate]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login({ email, password });
      navigate(fromPathname, { replace: true });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        const apiMessage =
          typeof data === "object" &&
          data !== null &&
          "message" in data &&
          typeof (data as { message?: unknown }).message === "string"
            ? (data as { message: string }).message
            : null;
        setError(apiMessage || err.message || "Login failed");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Login failed");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Row className="align-items-center justify-content-center g-0 min-vh-100">
      <Col xxl={4} lg={6} md={8} xs={12} className="py-8 py-xl-0">
        <Card className="smooth-shadow-md">
          <Card.Body className="p-6">
            <div className="mb-4">
              <Link to="/">
                <Image
                  src="data:image/png;base64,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"
                  className="mb-2 d-block mx-auto"
                  style={{ width: "35%" }}
                  alt=""
                />
              </Link>
              <p className="mb-6">Please enter your user information.</p>
            </div>

            {hasMounted && (
              <Form onSubmit={handleSubmit}>
                {error && (
                  <Alert variant="danger" className="mb-3">
                    {error}
                  </Alert>
                )}

                <Form.Group className="mb-3" controlId="email">
                  <Form.Label>Email</Form.Label>
                  <Form.Control
                    type="email"
                    name="email"
                    placeholder="Enter address here"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </Form.Group>

                <Form.Group className="mb-3" controlId="password">
                  <Form.Label>Password</Form.Label>
                  <Form.Control
                    type="password"
                    name="password"
                    placeholder="**************"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </Form.Group>

                <div>
                  <div className="d-grid">
                    <Button variant="primary" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? "Signing In..." : "Sign In"}
                    </Button>
                  </div>
                </div>
              </Form>
            )}
          </Card.Body>
        </Card>
      </Col>
    </Row>
  );
};

export default SignIn;

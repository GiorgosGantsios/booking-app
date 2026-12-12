import React, { useState } from 'react';
import './CreateBusinessForm.css';
import { API_BASE_URL } from '../../config';

const emptyForm = {
  business_name: '',
  business_email: '',
  description: '',
  location: '',
};

const CreateBusinessForm = ({
  token,
  onCreated,
  onCancel,
  heading = 'Create a business',
  subheading = 'Tell customers what you offer and where to find you.',
  submitLabel = 'Create business',
}) => {
  const [formData, setFormData] = useState(emptyForm);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);

    if (!formData.business_name || !formData.description || !formData.location) {
      setError('Business name, description, and location are required.');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/business/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          business_name: formData.business_name,
          business_email: formData.business_email || null,
          description: formData.description,
          location: formData.location,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const detail = data?.detail;
        const message = typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map((err) => err.msg || 'Validation error').join(', ')
            : 'Failed to create business';
        throw new Error(message);
      }

      setFormData(emptyForm);
      onCreated(data);
    } catch (err) {
      setError(err.message || 'Failed to create business');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="create-business-card">
      <h3>{heading}</h3>
      <p className="create-business-subheading">{subheading}</p>

      {error && <div className="create-business-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Business Name *</label>
          <input
            type="text"
            name="business_name"
            value={formData.business_name}
            onChange={handleChange}
            placeholder="e.g., Sunset Hair Studio"
            required
          />
        </div>

        <div className="form-group">
          <label>Business Email</label>
          <input
            type="email"
            name="business_email"
            value={formData.business_email}
            onChange={handleChange}
            placeholder="contact@yourbusiness.com"
          />
        </div>

        <div className="form-group">
          <label>Description *</label>
          <input
            type="text"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="What do you offer?"
            required
          />
        </div>

        <div className="form-group">
          <label>Location *</label>
          <input
            type="text"
            name="location"
            value={formData.location}
            onChange={handleChange}
            placeholder="City, neighborhood, or address"
            required
          />
        </div>

        <div className="form-actions">
          {onCancel && (
            <button type="button" className="cancel-button" onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
          )}
          <button type="submit" className="submit-button" disabled={submitting}>
            {submitting ? 'Creating…' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateBusinessForm;

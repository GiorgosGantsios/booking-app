import React, { useEffect, useState } from 'react';
import './BusinessOfferings.css';

const BusinessOfferings = ({ token, onBack }) => {
  const [user, setUser] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [offerings, setOfferings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingOffering, setEditingOffering] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    duration: '',
    price: '',
    available_days: '',
    start_time: '',
    end_time: '',
  });
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    const fetchBusinessData = async () => {
      setLoading(true);
      setError(null);

      try {
        // Get current user info
        const userResponse = await fetch('http://localhost:8000/users/me', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (!userResponse.ok) {
          const errorPayload = await userResponse.json().catch(() => null);
          throw new Error(errorPayload?.detail || 'Unable to load account information');
        }

        const userData = await userResponse.json();
        setUser(userData);

        // Get businesses owned by this user
        const businessesResponse = await fetch('http://localhost:8000/business/', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (businessesResponse.ok) {
          const businessesData = await businessesResponse.json();
          const userBusinesses = businessesData.filter(b => b.user_id === userData.id);
          setBusinesses(userBusinesses);
          
          if (userBusinesses.length > 0) {
            // Select first business by default
            const firstBusiness = userBusinesses[0];
            setSelectedBusinessId(firstBusiness.id.toString());
            
            // Fetch offerings for the first business
            await fetchOfferingsForBusiness(firstBusiness.id);
          }
        }
      } catch (fetchError) {
        if (fetchError.name !== 'AbortError') {
          console.error('Fetch error:', fetchError);
          setError(fetchError.message || 'Unable to load business data');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchBusinessData();

    return () => controller.abort();
  }, [token]);

  const fetchOfferingsForBusiness = async (businessId) => {
    try {
      const offeringsResponse = await fetch(`http://localhost:8000/offerings/business/${businessId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (offeringsResponse.ok) {
        const offeringsData = await offeringsResponse.json();
        console.log('Fetched offerings:', offeringsData);
        setOfferings(offeringsData);
      }
    } catch (err) {
      console.error('Error fetching offerings:', err);
    }
  };

  const handleBusinessChange = (e) => {
    const businessId = e.target.value;
    setSelectedBusinessId(businessId);
    if (businessId) {
      fetchOfferingsForBusiness(parseInt(businessId));
    } else {
      setOfferings([]);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      duration: '',
      price: '',
      available_days: '',
      start_time: '',
      end_time: '',
    });
    setShowAddForm(false);
    setEditingOffering(null);
    setFormError(null);
  };

  const handleAddOffering = async (e) => {
    e.preventDefault();
    setFormError(null);
    
    if (!selectedBusinessId) {
      setFormError('Please select a business first.');
      return;
    }

    // Validate form data
    if (!formData.name || !formData.duration || !formData.price || !formData.available_days || !formData.start_time || !formData.end_time) {
      setFormError('All fields are required.');
      return;
    }

    // Parse available_days to array
    const availableDaysArray = formData.available_days.split(',').map(day => day.trim().toLowerCase());

    const offeringData = {
      business_id: parseInt(selectedBusinessId),
      name: formData.name,
      duration: parseInt(formData.duration),
      price: parseFloat(formData.price),
      available_days: availableDaysArray,
      start_time: `${formData.start_time}:00`,
      end_time: `${formData.end_time}:00`,
    };

    console.log('Sending offering data:', offeringData);

    try {
      const response = await fetch('http://localhost:8000/offerings/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(offeringData),
      });

      const responseData = await response.json();
      console.log('Response:', response.status, responseData);

      if (!response.ok) {
        let errorMessage = 'Failed to create offering';
        if (responseData.detail) {
          if (typeof responseData.detail === 'string') {
            errorMessage = responseData.detail;
          } else if (Array.isArray(responseData.detail)) {
            errorMessage = responseData.detail.map(err => err.msg || err.loc?.join('.') || 'Validation error').join(', ');
          }
        }
        throw new Error(errorMessage);
      }

      setOfferings(prev => [...prev, responseData]);
      resetForm();
    } catch (err) {
      console.error('Create offering error:', err);
      setFormError(err.message);
    }
  };

  const handleEditOffering = (offering) => {
    setEditingOffering(offering);
    setFormData({
      name: offering.name || '',
      duration: offering.duration?.toString() || '',
      price: offering.price?.toString() || '',
      available_days: Array.isArray(offering.available_days) ? offering.available_days.join(',') : (offering.available_days || ''),
      start_time: offering.start_time ? offering.start_time.slice(0, 5) : '',
      end_time: offering.end_time ? offering.end_time.slice(0, 5) : '',
    });
    setShowAddForm(true);
    setFormError(null);
  };

  const handleUpdateOffering = async (e) => {
    e.preventDefault();
    setFormError(null);
    
    if (!editingOffering) return;

    // Build update data with only provided fields
    const updateData = {};
    if (formData.name) updateData.name = formData.name;
    if (formData.duration) updateData.duration = parseInt(formData.duration);
    if (formData.price) updateData.price = parseFloat(formData.price);
    if (formData.available_days) {
      updateData.available_days = formData.available_days.split(',').map(day => day.trim().toLowerCase());
    }
    if (formData.start_time) updateData.start_time = `${formData.start_time}:00`;
    if (formData.end_time) updateData.end_time = `${formData.end_time}:00`;

    console.log('Updating offering:', updateData);

    try {
      const response = await fetch(`http://localhost:8000/offerings/${editingOffering.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updateData),
      });

      const responseData = await response.json();
      console.log('Update response:', response.status, responseData);

      if (!response.ok) {
        let errorMessage = 'Failed to update offering';
        if (responseData.detail) {
          if (typeof responseData.detail === 'string') {
            errorMessage = responseData.detail;
          } else if (Array.isArray(responseData.detail)) {
            errorMessage = responseData.detail.map(err => err.msg || 'Validation error').join(', ');
          }
        }
        throw new Error(errorMessage);
      }

      setOfferings(prev => prev.map(o => o.id === editingOffering.id ? responseData : o));
      resetForm();
    } catch (err) {
      console.error('Update offering error:', err);
      setFormError(err.message);
    }
  };

  const handleDeleteOffering = async (offeringId) => {
    if (!window.confirm('Are you sure you want to delete this offering?')) return;

    try {
      const response = await fetch(`http://localhost:8000/offerings/${offeringId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to delete offering');
      }

      setOfferings(prev => prev.filter(o => o.id !== offeringId));
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div className="business-offerings-container">
        <div className="business-offerings-card">Loading offerings…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="business-offerings-container">
        <div className="business-offerings-card">
          <div className="error-message">{error}</div>
          <button type="button" className="back-button" onClick={onBack}>
            ← Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="business-offerings-container">
      <div className="business-offerings-card">
        <div className="offerings-header">
          <div>
            <div className="offerings-title">Manage Offerings</div>
            <div className="offerings-subtitle">
              {user?.username || 'Business Owner'}
            </div>
          </div>
          <div className="offerings-header-actions">
            <button 
              type="button" 
              className="add-offering-button"
              onClick={() => {
                setEditingOffering(null);
                resetForm();
                setShowAddForm(true);
              }}
            >
              + Add Offering
            </button>
            <button type="button" className="back-button" onClick={onBack}>
              ← Back to Dashboard
            </button>
          </div>
        </div>

        {/* Business Selector */}
        {businesses.length > 1 && (
          <div className="business-selector">
            <label htmlFor="business-select">Select Business:</label>
            <select 
              id="business-select"
              value={selectedBusinessId} 
              onChange={handleBusinessChange}
              className="business-select"
            >
              {businesses.map(business => (
                <option key={business.id} value={business.id}>
                  {business.business_name}
                </option>
              ))}
            </select>
          </div>
        )}

        {showAddForm && (
          <div className="offering-form-overlay">
            <div className="offering-form-card">
              <h3>{editingOffering ? 'Edit Offering' : 'Add New Offering'}</h3>
              {formError && <div className="form-error">{formError}</div>}
              
              {/* Business selector in form (always show if multiple businesses) */}
              {businesses.length > 1 && !editingOffering && (
                <div className="form-group">
                  <label>Business *</label>
                  <select 
                    name="business_id"
                    value={selectedBusinessId}
                    onChange={handleBusinessChange}
                    required
                  >
                    {businesses.map(business => (
                      <option key={business.id} value={business.id}>
                        {business.business_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              
              {businesses.length === 1 && !editingOffering && (
                <div className="form-group">
                  <label>Business</label>
                  <div className="static-field">{businesses[0].business_name}</div>
                </div>
              )}

              <form onSubmit={editingOffering ? handleUpdateOffering : handleAddOffering}>
                <div className="form-group">
                  <label>Service Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Haircut"
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Duration (minutes) *</label>
                    <input
                      type="number"
                      name="duration"
                      value={formData.duration}
                      onChange={handleInputChange}
                      placeholder="30"
                      min="1"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Price ($) *</label>
                    <input
                      type="number"
                      name="price"
                      value={formData.price}
                      onChange={handleInputChange}
                      placeholder="50"
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Available Days *</label>
                  <input
                    type="text"
                    name="available_days"
                    value={formData.available_days}
                    onChange={handleInputChange}
                    placeholder="mon,tue,wed,thu,fri"
                    required
                  />
                  <small>Comma-separated: mon,tue,wed,thu,fri,sat,sun</small>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Start Time *</label>
                    <input
                      type="time"
                      name="start_time"
                      value={formData.start_time}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>End Time *</label>
                    <input
                      type="time"
                      name="end_time"
                      value={formData.end_time}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" className="cancel-button" onClick={resetForm}>
                    Cancel
                  </button>
                  <button type="submit" className="submit-button">
                    {editingOffering ? 'Update Offering' : 'Create Offering'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="offerings-list">
          {offerings.length > 0 ? (
            offerings.map((offering) => (
              <div key={offering.id} className="offering-card">
                <div className="offering-info">
                  <h3 className="offering-name">{offering.name}</h3>
                  <div className="offering-details">
                    <span className="offering-detail">
                      <strong>Duration:</strong> {offering.duration} min
                    </span>
                    <span className="offering-detail">
                      <strong>Price:</strong> ${offering.price}
                    </span>
                    {offering.available_days && (
                      <span className="offering-detail">
                        <strong>Days:</strong> {Array.isArray(offering.available_days) ? offering.available_days.join(', ') : offering.available_days}
                      </span>
                    )}
                    {offering.start_time && offering.end_time && (
                      <span className="offering-detail">
                        <strong>Hours:</strong> {typeof offering.start_time === 'string' ? offering.start_time.slice(0,5) : offering.start_time} - {typeof offering.end_time === 'string' ? offering.end_time.slice(0,5) : offering.end_time}
                      </span>
                    )}
                  </div>
                </div>
                <div className="offering-actions">
                  <button
                    type="button"
                    className="edit-button"
                    onClick={() => handleEditOffering(offering)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="delete-button"
                    onClick={() => handleDeleteOffering(offering.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="no-offerings">
              <p>You don't have any offerings yet.</p>
              <p>Click "Add Offering" to create your first service.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BusinessOfferings;